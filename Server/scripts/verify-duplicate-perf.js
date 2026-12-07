/**
 * Live-DB check: bulk duplicate endpoints copy everything correctly and fast.
 * Duplicates one real block + one real floor, verifies counts, deletes copies.
 * Run: node scripts/verify-duplicate-perf.js
 */
const BlockModel = require('../src/models/blockModel');
const FloorModel = require('../src/models/floorModel');
const RoomModel = require('../src/models/roomModel');

(async () => {
  const { query } = require('../src/config/db');
  const c0 = Date.now();
  await query('SELECT 1');
  console.log(`cold connection + query: ${Date.now() - c0}ms`);
  const c1 = Date.now();
  await query('SELECT 1');
  console.log(`warm pooled query: ${Date.now() - c1}ms`);
  const blocks = await BlockModel.list({ limit: 1 });
  if (!blocks.length) {
    console.log('NO-BLOCKS: database has no blocks, skipping live duplicate test');
    process.exit(0);
  }
  const src = blocks[0];
  const floors = await FloorModel.list({ block_id: src.id });
  let expectedRooms = 0;
  for (const f of floors) expectedRooms += await RoomModel.count({ floor_id: f.id });
  console.log(`source block ${src.id} (${src.name}): ${floors.length} floors, ${expectedRooms} rooms`);

  const name = `__perf_test_copy_${Date.now()}`;
  const t0 = Date.now();
  const result = await BlockModel.duplicate(src.id, { name }, null);
  const dt = Date.now() - t0;
  console.log(`bulk block duplicate: ${dt}ms, floors=${result.floors}, rooms=${result.rooms}`);
  if (result.floors !== floors.length || result.rooms !== expectedRooms) throw new Error('COUNT MISMATCH');
  await BlockModel.delete(result.block.id);
  console.log('cleanup block copy: deleted');

  if (floors.length) {
    const f0 = floors[0];
    const rc = await RoomModel.count({ floor_id: f0.id });
    const t1 = Date.now();
    const fres = await FloorModel.duplicate(f0.id, {}, null);
    const dt1 = Date.now() - t1;
    console.log(`bulk floor duplicate: ${dt1}ms, rooms=${fres.rooms.length} (expected ${rc})`);
    if (fres.rooms.length !== rc) throw new Error('ROOM COUNT MISMATCH');
    await FloorModel.delete(fres.floor.id);
    console.log('cleanup floor copy: deleted');
  }
  console.log('PERF-OK');
  process.exit(0);
})().catch((e) => { console.error('PERF-FAIL', e.message); process.exit(1); });
