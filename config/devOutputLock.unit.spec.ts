import { mkdtempSync, rmSync } from 'node:fs'
import { Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, onTestFinished, vi } from 'vitest'
import { acquireDevOutputLock } from './devOutputLock'

it('prevents concurrent writers and releases the output when the owner closes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ylc-dev-lock-'))
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
  const owner = await acquireDevOutputLock(dir)
  try {
    await expect(acquireDevOutputLock(dir)).rejects.toThrow('Another dev server may be using it')
  } finally {
    await new Promise<void>((resolve, reject) => owner.close(error => (error ? reject(error) : resolve())))
  }
  const next = await acquireDevOutputLock(dir)
  await new Promise<void>((resolve, reject) => next.close(error => (error ? reject(error) : resolve())))
})

it.each(['EPERM', 'EACCES'])('explains the local listener requirement on %s and preserves the cause', async code => {
  const cause = Object.assign(new Error('listen failed'), { code })
  vi.spyOn(Server.prototype, 'listen').mockImplementationOnce(function (this: Server) {
    this.emit('error', cause)
    return this
  })
  await expect(acquireDevOutputLock('.output')).rejects.toMatchObject({
    message: expect.stringContaining(`${code}. Run where loopback listeners are allowed`),
    cause,
  })
})
