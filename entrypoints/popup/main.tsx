import { mountExtensionPage } from '@/shared/runtime/mountExtensionPage'
import { isBackupTab } from './backupTab'
import { Popup } from './Popup'
import './main.css'

if (isBackupTab()) document.documentElement.dataset.ylcBackupTab = ''

void mountExtensionPage(<Popup />)
