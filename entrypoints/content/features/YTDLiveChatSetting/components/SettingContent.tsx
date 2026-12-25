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
  TbSpacingVertical,
  TbTextShadow,
  TbTextSize,
  TbTypography,
  TbUser,
  TbUserCircle,
} from '@/shared/components/icons'
import { Switch } from '@/shared/components/Switch'
import { useT } from '@/shared/i18n/react'
import { effectiveAppearanceAtoms, effectiveDisplayAtoms, membershipNameUsesDefaultColorAtom } from '@/shared/state'
import { cn } from '@/shared/utils/cn'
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
  dependent = false,
  children,
}: {
  icon: IconType
  title: string
  /** Indents a setting that only takes effect while the one above it is on. */
  dependent?: boolean
  children: ReactNode
}) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: the toggle <input> control is supplied through the children prop
  <label className={cn('ylc-row', dependent && 'ylc-row--dependent')}>
    <span className='ylc-row-label'>
      <span className='ylc-row-icon' aria-hidden='true'>
        <Icon size={19} />
      </span>
      <span className='ylc-row-title'>{title}</span>
    </span>
    <span className='ylc-row-action ylc-row-action--auto'>{children}</span>
  </label>
)

const ToggleSettingSwitch = ({ settingKey, label }: { settingKey: ToggleSettingKey; label: string }) => {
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

const DisplayToggleSettingSwitch = ({ settingKey, label }: { settingKey: ChatElementKey; label: string }) => {
  return <ToggleSettingSwitch settingKey={settingKey} label={label} />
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
        <ToggleRow icon={TbEye} title={t('content.setting.alwaysOnDisplay')}>
          <ToggleSettingSwitch settingKey='idleVisibility' label={t('content.setting.alwaysOnDisplay')} />
        </ToggleRow>
        {showWhenIdle && (
          <ToggleRow icon={TbMessageCircle} title={t('content.setting.chatOnlyDisplay')} dependent>
            <ToggleSettingSwitch settingKey='contentMode' label={t('content.setting.chatOnlyDisplay')} />
          </ToggleRow>
        )}
      </SettingGroup>

      <SettingGroup legend={t('content.setting.group.colors')}>
        <ControlRow icon={TbPaint} title={t('content.setting.backgroundColor')}>
          <YLCColorPicker settingKey='backgroundColor' labelKey='content.setting.backgroundColor' />
        </ControlRow>
        {/* Blur softens the video behind the background; it never touches the text. */}
        <ControlRow icon={TbBlur} title={t('content.setting.blur')}>
          <YLCNumberSlider settingKey='blur' labelKey='content.setting.blur' />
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
        <ControlRow icon={TbTextShadow} title={t('content.setting.textShadow')}>
          <YLCNumberSlider settingKey='textShadow' labelKey='content.setting.textShadow' />
        </ControlRow>
        <ControlRow icon={TbSpacingVertical} title={t('content.setting.space')}>
          <YLCNumberSlider settingKey='spacing' labelKey='content.setting.space' />
        </ControlRow>
      </SettingGroup>

      <SettingGroup legend={t('content.setting.group.elements')}>
        <ToggleRow icon={TbUser} title={t('content.setting.userNameDisplay')}>
          <DisplayToggleSettingSwitch settingKey='showUserName' label={t('content.setting.userNameDisplay')} />
        </ToggleRow>
        <ToggleRow icon={TbUserCircle} title={t('content.setting.userIconDisplay')}>
          <DisplayToggleSettingSwitch settingKey='showUserIcon' label={t('content.setting.userIconDisplay')} />
        </ToggleRow>
        <ToggleRow icon={TbCoin} title={t('content.setting.superChatBarDisplay')}>
          <DisplayToggleSettingSwitch settingKey='showSuperChatBar' label={t('content.setting.superChatBarDisplay')} />
        </ToggleRow>
        <ToggleRow icon={TbPin} title={t('content.setting.pollsAndPinnedMessagesDisplay')}>
          <DisplayToggleSettingSwitch settingKey='showPollsAndPinnedMessages' label={t('content.setting.pollsAndPinnedMessagesDisplay')} />
        </ToggleRow>
        <ToggleRow icon={TbFilter} title={t('content.setting.membersOnly')}>
          <DisplayToggleSettingSwitch settingKey='hideRegularMessages' label={t('content.setting.membersOnly')} />
        </ToggleRow>
      </SettingGroup>
    </>
  )
}
