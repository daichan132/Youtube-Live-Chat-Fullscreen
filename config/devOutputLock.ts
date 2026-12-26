import { createHash } from 'node:crypto'
import { createServer, type Server } from 'node:net'
import { resolve } from 'node:path'

const describeLockError = (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') return 'Another dev server may be using it. Check for a writer in this checkout.'
  if (error.code === 'EPERM' || error.code === 'EACCES') {
    return `Binding to 127.0.0.1 failed with ${error.code}. Run where loopback listeners are allowed.`
  }
  return error.message
}

/** Keep concurrent WXT servers from writing incompatible manifests and HTML to one output directory. */
export const acquireDevOutputLock = async (outDir: string): Promise<Server> => {
  const hash = createHash('sha256').update(resolve(outDir)).digest().readUInt32BE(0)
  const port = 40000 + (hash % 20000)
  const lock = createServer()
  await new Promise<void>((resolveLock, reject) => {
    lock.once('error', error => reject(new Error(`Cannot lock dev output ${outDir}. ${describeLockError(error)}`, { cause: error })))
    lock.listen(port, '127.0.0.1', () => resolveLock())
  })
  return lock
}
