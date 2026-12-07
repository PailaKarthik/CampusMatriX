const { query, transaction } = require('../config/db');
const { formatResponse } = require('../utils/responseFormatter');
const { parseCampusBounds } = require('../utils/campusBounds');

const campusName = "COALESCE(NULLIF(p.university, ''), NULLIF(u.college, ''), p.title)";
const position = ({ x, y }) => ({ x, y });
const dimensions = ({ width, height }) => ({ width, height });
const floorDetails = (floor) => ({
  id: floor.id, block_id: floor.block_id, floor_number: floor.floor_number,
  position: { x: null, y: null }, dimensions: { width: null, height: null }, rooms: [],
});

function storedCampusBounds(project) {
  try {
    return parseCampusBounds(project);
  } catch (error) {
    if (error.status !== 400) throw error;
    return null;
  }
}

async function listCampuses(req, res) {
  const { rows } = await query(`
    SELECT p.id, p.title, ${campusName} AS university, pl.token,
           p.top_left_lat, p.top_left_lng, p.bottom_right_lat, p.bottom_right_lng
    FROM projects p JOIN users u ON u.id = p.owner_id
    JOIN project_links pl ON pl.id = (SELECT MAX(id) FROM project_links WHERE project_id = p.id)
    ORDER BY university, p.title, p.id
  `);
  const campuses = rows.map((project) => {
    const { id, title, university, token } = project;
    const bounds = storedCampusBounds(project);
    return {
      id, title, university, token,
      latitude: bounds ? (bounds.top_left_lat + bounds.bottom_right_lat) / 2 : null,
      longitude: bounds ? (bounds.top_left_lng + bounds.bottom_right_lng) / 2 : null,
    };
  });
  return res.json(formatResponse(true, 'Published campuses', campuses));
}

function blockCoordinates(block, project, bounds) {
  if (!bounds || !project.canvas_width || !project.canvas_height) return null;
  if (![block.x, block.y, block.width, block.height].every(Number.isFinite) || block.width <= 0 || block.height <= 0) return null;
  const horizontal = (block.x + block.width / 2) / project.canvas_width;
  const vertical = (block.y + block.height / 2) / project.canvas_height;
  if (horizontal < 0 || horizontal > 1 || vertical < 0 || vertical > 1) return null;
  return {
    latitude: bounds.top_left_lat - vertical * (bounds.top_left_lat - bounds.bottom_right_lat),
    longitude: bounds.top_left_lng + horizontal * (bounds.bottom_right_lng - bounds.top_left_lng),
  };
}

async function loadCampus(projectLookup, values, { publishedOnly = true } = {}) {
  return transaction(async (client) => {
    const { rows: [project] } = await client.query(`
      SELECT p.*, ${campusName} AS university_name FROM projects p
      JOIN users u ON u.id = p.owner_id WHERE ${projectLookup}
      ${publishedOnly ? 'AND EXISTS (SELECT 1 FROM project_links pl WHERE pl.project_id = p.id)' : ''}
    `, values);
    if (!project) return null;

    const { rows: blocks } = await client.query('SELECT * FROM blocks WHERE project_id = $1 ORDER BY id', [project.id]);
    const { rows: floors } = await client.query(`
      SELECT f.* FROM floors f JOIN blocks b ON b.id = f.block_id
      WHERE b.project_id = $1 ORDER BY f.floor_number, f.id
    `, [project.id]);
    const { rows: rooms } = await client.query(`
      SELECT r.* FROM rooms r JOIN floors f ON f.id = r.floor_id
      JOIN blocks b ON b.id = f.block_id WHERE b.project_id = $1 ORDER BY r.name, r.id
    `, [project.id]);
    const { rows: timetables } = await client.query(`
      SELECT t.id, t.room_id, t.day, t.start_time, t.end_time, t.subject, t.lecturer, t.batch, t.color, t.notes
      FROM timetables t JOIN rooms r ON r.id = t.room_id JOIN floors f ON f.id = r.floor_id
      JOIN blocks b ON b.id = f.block_id WHERE b.project_id = $1
      ORDER BY COALESCE(array_position(ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], LOWER(t.day)), 0),
               t.start_time, t.id
    `, [project.id]);
    let facultyByRoom = new Map();
    try {
      const { rows: faculty } = await client.query(`
        SELECT rf.* FROM room_faculty rf JOIN rooms r ON r.id = rf.room_id
        JOIN floors f ON f.id = r.floor_id JOIN blocks b ON b.id = f.block_id
        WHERE b.project_id = $1 ORDER BY rf.name, rf.id
      `, [project.id]);
      for (const member of faculty) {
        if (!facultyByRoom.has(member.room_id)) facultyByRoom.set(member.room_id, []);
        facultyByRoom.get(member.room_id).push({
          id: member.id, name: member.name, title: member.title,
          department: member.department,
        });
      }
    } catch {
      facultyByRoom = new Map();
    }

    const bounds = storedCampusBounds(project);
    const blocksById = new Map(blocks.map((block) => [block.id, {
      id: block.id, project_id: project.id, name: block.name, type: block.type || 'block',
      shape: block.shape || 'rectangle', position: position(block), dimensions: dimensions(block),
      rotation: Number(block.rotation ?? 0), curve: Number(block.curve ?? 0), color: block.color || null,
      coordinates: blockCoordinates(block, project, bounds), floors: [],
    }]));
    const floorsById = new Map(floors.map((floor) => [floor.id, floorDetails(floor)]));
    const roomsById = new Map(rooms.map((room) => [room.id, {
      id: room.id, floor_id: room.floor_id, name: room.name, room_type: room.room_type,
      branch: room.branch, time_table: room.time_table, photo_url: room.photo_url || null,
      position: position(room), dimensions: dimensions(room),
      rotation: Number(room.rotation ?? 0), color: room.color || null,
      capacity: room.capacity, coordinates: { latitude: room.latitude, longitude: room.longitude },
      created_at: room.created_at, timetable: [], faculty: facultyByRoom.get(room.id) || [],
    }]));
    for (const floor of floorsById.values()) blocksById.get(floor.block_id).floors.push(floor);
    for (const room of roomsById.values()) floorsById.get(room.floor_id).rooms.push(room);
    for (const slot of timetables) roomsById.get(slot.room_id).timetable.push(slot);

    return {
      id: project.id, title: project.title, university: project.university_name,
      canvas_width: project.canvas_width, canvas_height: project.canvas_height, created_at: project.created_at,
      orientation_deg: Number(project.orientation_deg ?? 0),
      bounds: bounds && {
        top_left: { lat: bounds.top_left_lat, lng: bounds.top_left_lng },
        bottom_right: { lat: bounds.bottom_right_lat, lng: bounds.bottom_right_lng },
        min_lat: bounds.bottom_right_lat, max_lat: bounds.top_left_lat,
        min_lng: bounds.top_left_lng, max_lng: bounds.bottom_right_lng,
      },
      blocks: [...blocksById.values()],
    };
  }, { readOnly: true });
}

async function getProjectByToken(req, res) {
  const project = await loadCampus('p.id = (SELECT project_id FROM project_links WHERE LOWER(token) = LOWER($1))', [req.params.token]);
  if (!project) return res.status(404).json(formatResponse(false, 'Campus map is unavailable'));
  return res.json(formatResponse(true, 'Campus map', project));
}

async function getBlockPublic(req, res) {
  const id = Number(req.params.blockId);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json(formatResponse(false, 'Invalid block ID'));
  const project = await loadCampus('p.id = (SELECT project_id FROM blocks WHERE id = $1)', [id]);
  const block = project?.blocks.find((entry) => entry.id === id);
  if (!block) return res.status(404).json(formatResponse(false, 'Block not found'));
  return res.json(formatResponse(true, 'Block details', { ...block, project_title: project.title }));
}

async function getFloorPublic(req, res) {
  const id = Number(req.params.floorId);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json(formatResponse(false, 'Invalid floor ID'));
  const project = await loadCampus('p.id = (SELECT b.project_id FROM floors f JOIN blocks b ON b.id = f.block_id WHERE f.id = $1)', [id]);
  const block = project?.blocks.find((entry) => entry.floors.some((floor) => floor.id === id));
  const floor = block?.floors.find((entry) => entry.id === id);
  if (!floor) return res.status(404).json(formatResponse(false, 'Floor not found'));
  return res.json(formatResponse(true, 'Floor details', {
    ...floor, block_name: block.name, project_id: project.id, project_title: project.title,
  }));
}

module.exports = { listCampuses, getProjectByToken, getBlockPublic, getFloorPublic, loadCampus };
