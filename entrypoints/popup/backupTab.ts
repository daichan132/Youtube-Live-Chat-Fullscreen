/** Firefox can close a toolbar popup while its file picker is open, so a backup is imported in a tab at this address. */
export const BACKUP_TAB_HREF = '?backup'

export const isBackupTab = () => new URL(window.location.href).searchParams.has('backup')
