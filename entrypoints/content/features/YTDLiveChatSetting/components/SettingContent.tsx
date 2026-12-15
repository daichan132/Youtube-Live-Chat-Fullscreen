import { useAtomValue } from 'jotai'
import { type ReactNode, useId } from 'react'
import {
  type IconType,
  TbBlur,
  TbCoin,
  TbCrown,
  TbEye,
  TbFilter,
  TbMessageCircle,
  TbPaint,
  TbPalette,
  TbPin,
  TbReset,
  TbSpacingHorizontal,
  TbTextSize,
  TbTypography,
  TbUser,
  TbUserCircle,
} from '@/shared/components/icons'
import { Switch } from '@/shared/components/Switch'
import { useT } from '@/shared/i18n/react'
import { effectiveAppearanceAtoms, effectiveDisplayAtoms, membershipNameUsesDefaultColorAtom } from '@/shared/state'
import { useStyleHistoryCommands } from '../styleHistoryCommands'
import { FontFamilyInput } from './YLCChangeItems/FontFamilyInput'
import { YLCColorPicker } from './YLCChangeItems/YLCColorPicker'
import { YLCNumberSlider } from './YLCChangeItems/YLCNumberSlider'

type ChatElementKey = 'showUserName' | 'showUserIcon' | 'showSuperChatBar' | 'showPollsAndPinnedMessages' | 'hideRegularMessages'
type ToggleSettingKey = 'idleVisibility' | 'contentMode' | ChatElementKey

const SettingGroup = ({ legend, children }: { legend: string; children: ReactNode }) => (
  <fieldset className='ylc-setting-group'>
    <legend className='ylc-setting-group-legend'>{legend}</legend>
    {children}
  </fieldset>
)

const ControlRow = ({ icon: Icon, title, children }: { icon: IconType; title: string; children: ReactNode }) => (
  <div className='ylc-row'>
    <div className='ylc-row-label'>
      <span className='ylc-row-icon' aria-hidden='true'>
        <Icon size={19} />
      </span>
      <p className='ylc-row-title'>{title}</p>
    </div>
    <div className='ylc-row-action'>{children}</div>
  </div>
)

const ToggleRow = ({
  icon: Icon,
  title,
  settingKey,
  description,
}: {
  icon: IconType
  title: string
  settingKey: ToggleSettingKey
  description?: string
}) => {
  const descriptionId = useId()
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the toggle <input> control is supplied through the children prop
    <label className='ylc-row'>
      <span className='ylc-row-label'>
        <span className='ylc-row-icon' aria-hidden='true'>
          <Icon size={19} />
        </span>
        <span className='ylc-row-title'>
          {title}
          {description && (
            <span id={descriptionId} className='ylc-row-description'>
              {description}
            </span>
          )}
        </span>
      </span>
      <span className='ylc-row-action ylc-row-action--auto'>
        <ToggleSettingSwitch settingKey={settingKey} label={title} describedBy={description ? descriptionId : undefined} />
      </span>
    </label>
  )
}

const ToggleSettingSwitch = ({
  settingKey,
  label,
  describedBy,
}: {
  settingKey: ToggleSettingKey
  label: string
  describedBy: string | undefined
}) => {
  const id = useId()
  const value = useAtomValue(
    settingKey === 'idleVisibility'
      ? effectiveDisplayAtoms.idleVisibility
      : settingKey === 'contentMode'
        ? effectiveDisplayAtoms.contentMode
        : effectiveAppearanceAtoms[settingKey],
  )
  const { commitYLCStyleUpdate } = useStyleHistoryCommands()
  const checked =
    settingKey === 'idleVisibility' ? value === 'always-visible' : settingKey === 'contentMode' ? value === 'messages-only' : value === true

  return (
    <Switch
      checked={checked}
      id={id}
      aria-label={label}
      aria-describedby={describedBy}
      onChange={nextChecked => {
        if (settingKey === 'idleVisibility') {
          commitYLCStyleUpdate({ display: { idleVisibility: nextChecked ? 'always-visible' : 'auto-hide' } })
          return
        }
        if (settingKey === 'contentMode') {
          commitYLCStyleUpdate({ display: { contentMode: nextChecked ? 'messages-only' : 'full-chat' } })
          return
        }
        commitYLCStyleUpdate({ appearance: { [settingKey]: nextChecked } })
      }}
    />
  )
}

const MembershipNameColorSetting = () => {
  const isDefault = useAtomValue(membershipNameUsesDefaultColorAtom)
  const { commitYLCStyleUpdate } = useStyleHistoryCommands()
  const t = useT()

  const resetToDefault = () => {
    commitYLCStyleUpdate({ appearance: { membershipNameColor: { mode: 'youtube-default' } } })
  }
  const resetLabel = t('content.setting.resetToDefaultColor')

  return (
    <div className='ylc-color-field'>
      <YLCColorPicker settingKey='membershipNameColor' labelKey='content.setting.membershipNameColor' />
      <span className='ylc-theme-tooltip' data-tooltip={resetLabel}>
        <button
          type='button'
          className='ylc-color-reset h-[36px] w-[36px] shrink-0 inline-flex items-center justify-center rounded-[8px] border border-solid ylc-theme-border ylc-theme-surface ylc-theme-text-secondary hover:text-[var(--ylc-text-primary)] hover:bg-[var(--ylc-hover-surface)] cursor-pointer transition-colors duration-160 ylc-theme-focus-ring disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--ylc-text-secondary)]'
          onClick={resetToDefault}
          disabled={isDefault}
          aria-label={resetLabel}
        >
          <TbReset size={18} />
        </button>
      </span>
    </div>
  )
}

export const SettingContent = () => {
  const t = useT()
  const showWhenIdle = useAtomValue(effectiveDisplayAtoms.idleVisibility) === 'always-visible'

  return (
    <>
      <SettingGroup legend={t('content.setting.group.display')}>
        <ToggleRow icon={TbEye} title={t('content.setting.alwaysOnDisplay')} settingKey='idleVisibility' />
        {showWhenIdle && <ToggleRow icon={TbMessageCircle} title={t('content.setting.chatOnlyDisplay')} settingKey='contentMode' />}
      </SettingGroup>

      <SettingGroup legend={t('content.setting.group.colors')}>
        <ControlRow icon={TbPaint} title={t('content.setting.backgroundColor')}>
          <YLCColorPicker settingKey='backgroundColor' labelKey='content.setting.backgroundColor' />
        </ControlRow>
        <ControlRow icon={TbPalette} title={t('content.setting.fontColor')}>
          <YLCColorPicker settingKey='fontColor' labelKey='content.setting.fontColor' />
        </ControlRow>
        <ControlRow icon={TbCrown} title={t('content.setting.membershipNameColor')}>
          <MembershipNameColorSetting />
        </ControlRow>
      </SettingGroup>

      <SettingGroup legend={t('content.setting.group.text')}>
        <ControlRow icon={TbTypography} title={t('content.setting.fontFamily')}>
          <FontFamilyInput />
        </ControlRow>
        <ControlRow icon={TbTextSize} title={t('content.setting.fontSize')}>
          <YLCNumberSlider settingKey='fontSize' labelKey='content.setting.fontSize' />
        </ControlRow>
        <ControlRow icon={TbTypography} title={t('content.setting.textShadow')}>
          <YLCNumberSlider settingKey='textShadow' labelKey='content.setting.textShadow' />
        </ControlRow>
        <ControlRow icon={TbBlur} title={t('content.setting.blur')}>
          <YLCNumberSlider settingKey='blur' labelKey='content.setting.blur' />
        </ControlRow>
        <ControlRow icon={TbSpacingHorizontal} title={t('content.setting.space')}>
          <YLCNumberSlider settingKey='spacing' labelKey='content.setting.space' />
        </ControlRow>
      </SettingGroup>

      <SettingGroup legend={t('content.setting.group.elements')}>
        <ToggleRow icon={TbUser} title={t('content.setting.userNameDisplay')} settingKey='showUserName' />
        <ToggleRow icon={TbUserCircle} title={t('content.setting.userIconDisplay')} settingKey='showUserIcon' />
        <ToggleRow icon={TbCoin} title={t('content.setting.superChatBarDisplay')} settingKey='showSuperChatBar' />
        <ToggleRow icon={TbPin} title={t('content.setting.pollsAndPinnedMessagesDisplay')} settingKey='showPollsAndPinnedMessages' />
        <ToggleRow
          icon={TbFilter}
          title={t('content.setting.membersOnly')}
          description={t('content.setting.membersOnlyDescription')}
          settingKey='hideRegularMessages'
        />
      </SettingGroup>
    </>
  )
}
