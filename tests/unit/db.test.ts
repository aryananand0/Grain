import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { importCameraFile, importCube, saveCamera, newCameraId } from '../../src/cameras/exchange'
import { builtin } from '../../src/cameras'
import { cameraById, cameraFor, forgetCamera, loadRegistry, lutById } from '../../src/cameras/registry'
import { addItem, blobIds, db, deleteItems, getBlob, saveRecipe, setFavorite } from '../../src/db/db'
import { newRecipe } from '../../src/engine/recipe'

const recipe = newRecipe({ camera: 'porto400', seed: 3 })
const meta = { kind: 'photo' as const, takenAt: 1000, w: 4, h: 3, recipe, source: 'camera' as const, mime: 'image/jpeg' }
const blob = (s: string) => new Blob([s], { type: 'image/jpeg' })
beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

describe('gallery storage', () => {
  it('keeps originals through edits', async () => {
    const i = await addItem(meta, blob('original'))
    await saveRecipe(i.id, { ...recipe, adjust: { exposure: 0.5 } })
    const after = (await db.items.get(i.id))!
    expect(after.rev).toBe(1)
    expect(after.recipe.adjust.exposure).toBe(0.5)
    expect(after.orig).toBe(i.orig)
    expect((await getBlob(after.orig)).size).toBe(8)
  })
  it('survives closing and reopening the database', async () => {
    const i = await addItem(meta, blob('x'))
    db.close()
    await db.open()
    expect((await db.items.get(i.id))?.recipe).toEqual(recipe)
  })
  it('deletes every file that belongs to an item and nothing else', async () => {
    const a = await addItem({ ...meta, mode: 'wiggle' }, blob('clip'), { frames: [blob('1'), blob('2')], second: blob('b'), thumb: blob('t') })
    const b = await addItem(meta, blob('keep'))
    expect(blobIds(a)).toHaveLength(4)
    await deleteItems([a.id])
    expect(await db.items.count()).toBe(1)
    expect((await db.blobs.toArray()).map((x) => x.id)).toEqual([b.orig])
    expect(await db.thumbs.count()).toBe(0)
  })
  it('marks favourites in bulk', async () => {
    const a = await addItem(meta, blob('a')), b = await addItem(meta, blob('b'))
    await setFavorite([a.id, b.id], true)
    expect(await db.items.where('favorite').equals(1).count()).toBe(2)
    await setFavorite([a.id], false)
    expect(await db.items.where('favorite').equals(1).count()).toBe(1)
  })
  it('stores raw bytes where the browser refuses Blobs, as Safari Private Browsing does', async () => {
    vi.resetModules()
    const m = await import('../../src/db/db')
    const put = m.db.blobs.put.bind(m.db.blobs)
    m.db.blobs.put = ((r: any) => (r.blob ? Promise.reject(new DOMException('no', 'UnknownError')) : put(r))) as any
    const i = await m.addItem(meta, blob('secret'))
    expect((await m.db.blobs.get(i.orig))!.bytes!.byteLength).toBe(6)
    const back = await m.getBlob(i.orig)
    expect([await back.text(), back.type]).toEqual(['secret', 'image/jpeg'])
    m.db.close()
  })
  it('says plainly when a file has gone missing', async () => { await expect(getBlob('nope')).rejects.toThrow('missing') })
})

describe('own cameras', () => {
  it('persist, reload and keep their LUT', async () => {
    const lutId = await importCube('look.cube', 'LUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n')
    const c = await saveCamera({ ...builtin('porto400')!, id: newCameraId(), name: 'Mine', lutId })
    forgetCamera(c.id)
    expect(cameraById(c.id).id).toBe('porto400')
    await loadRegistry()
    expect(cameraById(c.id).name).toBe('Mine')
    expect(lutById(lutId)!.size).toBe(2)
  })
  it('import under a new id, so a file never replaces an existing camera', async () => {
    const text = JSON.stringify({ grain: 1, camera: { ...builtin('neon800')!, id: 'custom:same' } })
    const a = await importCameraFile(text), b = await importCameraFile(text)
    expect(a.id).not.toBe(b.id)
    expect(await db.cameras.count()).toBe(2)
  })
  it('finished photos keep their look after the camera is deleted', async () => {
    const c = await saveCamera({ ...builtin('porto400')!, id: newCameraId(), name: 'Temp' })
    const r = newRecipe({ camera: c.id, seed: 1, profile: c })
    await db.cameras.delete(c.id)
    forgetCamera(c.id)
    expect(cameraFor(r).name).toBe('Temp')
  })
})
