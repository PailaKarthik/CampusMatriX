/**
 * Regression test: block rotation/curve must persist across edits.
 * - A move/resize PUT that omits rotation must NOT reset the stored angle.
 * - A rotate PUT must store the new angle.
 *
 * Run: node scripts/verify-rotation-persistence.js
 * Uses mocked models (no database needed).
 */
const path = require('path')

const updateCalls = []
const createCalls = []

const blockModelPath = path.resolve(__dirname, '../src/models/blockModel.js')
const projectModelPath = path.resolve(__dirname, '../src/models/projectModel.js')

require.cache[blockModelPath] = {
  id: blockModelPath, filename: blockModelPath, loaded: true,
  exports: {
    getById: async () => ({ id: 1, project_id: 7, x: 10, y: 20, width: 100, height: 80, rotation: 45, color: '#22c55e' }),
    create: async (data) => { createCalls.push({ ...data }); return 2 },
    update: async (id, data) => {
      updateCalls.push({ ...data })
      return {
        id: 1, project_id: 7, name: 'Hall', type: 'building', shape: 'rectangle',
        x: data.x ?? 10, y: data.y ?? 20, width: data.width ?? 100, height: data.height ?? 80,
        rotation: data.rotation ?? 45, curve: data.curve ?? 0, color: data.color ?? '#22c55e',
      }
    },
  },
}
require.cache[projectModelPath] = {
  id: projectModelPath, filename: projectModelPath, loaded: true,
  exports: { getById: async () => ({ id: 7, owner_id: 1, canvas_width: 1200, canvas_height: 900 }) },
}

const controller = require('../src/controllers/blockController.js')

function mockRes() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this }, json(payload) { this.body = payload; return this } }
}

async function main() {
  // 1. Move/resize without rotation: model must receive NO rotation/curve keys
  //    with values (undefined is skipped by the real model, preserving the DB angle).
  let res = mockRes()
  await controller.updateBlock(
    { params: { id: '1' }, body: { x: 30, y: 40, width: 100, height: 80 }, user: { userId: 1 } },
    res
  )
  if (res.statusCode !== 200) throw new Error(`move-only update failed: ${JSON.stringify(res.body)}`)
  if (updateCalls[0].rotation !== undefined || updateCalls[0].curve !== undefined) {
    throw new Error(`move-only update would reset angles: ${JSON.stringify(updateCalls[0])}`)
  }
  console.log('ok - move/resize PUT leaves rotation/curve untouched')

  // 2. Rotate: the angle must pass through to the model.
  res = mockRes()
  await controller.updateBlock(
    { params: { id: '1' }, body: { rotation: 45 }, user: { userId: 1 } },
    res
  )
  if (res.statusCode !== 200) throw new Error(`rotate update failed: ${JSON.stringify(res.body)}`)
  if (updateCalls[1].rotation !== 45) throw new Error(`rotation not persisted: ${JSON.stringify(updateCalls[1])}`)
  if (res.body.data.rotation !== 45) throw new Error('response did not echo the saved rotation')
  console.log('ok - rotate PUT persists the angle and echoes it back')

  // 3. Rename-only update must preserve the stored color.
  res = mockRes()
  await controller.updateBlock(
    { params: { id: '1' }, body: { name: 'New hall' }, user: { userId: 1 } },
    res
  )
  if (res.statusCode !== 200) throw new Error(`rename update failed: ${JSON.stringify(res.body)}`)
  if (updateCalls[2].color !== undefined) throw new Error(`rename would clobber color: ${JSON.stringify(updateCalls[2])}`)
  if (res.body.data.color !== '#22c55e') throw new Error('response did not preserve the stored color')
  console.log('ok - rename PUT preserves the stored color')

  // 4. Create with a color stores and echoes it.
  res = mockRes()
  await controller.createBlock(
    { body: { project_id: 7, name: 'Library', x: 5, y: 5, width: 60, height: 40, color: '#4f74ff' }, user: { userId: 1 } },
    res
  )
  if (res.statusCode !== 201) throw new Error(`create with color failed: ${JSON.stringify(res.body)}`)
  if (createCalls[0].color !== '#4f74ff') throw new Error(`color not stored on create: ${JSON.stringify(createCalls[0])}`)
  console.log('ok - create PUT stores the color')

  // 5. Invalid color is rejected, never stored.
  res = mockRes()
  await controller.updateBlock(
    { params: { id: '1' }, body: { color: 'banana' }, user: { userId: 1 } },
    res
  )
  if (res.statusCode !== 400) throw new Error(`invalid color was not rejected: ${JSON.stringify(res.body)}`)
  console.log('ok - invalid color rejected with 400')

  console.log('rotation persistence: ALL CHECKS PASSED')
}

main().catch((error) => { console.error(`FAIL: ${error.message}`); process.exit(1) })
