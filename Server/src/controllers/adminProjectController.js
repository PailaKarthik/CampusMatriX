const { listProjects } = require('../models/adminProjectModel');
const { loadCampus } = require('./publicController');
const { formatResponse } = require('../utils/responseFormatter');

async function list(req, res) {
  const page = Number(req.query.page ?? 1);
  const search = req.query.search ?? '';
  if (!Number.isInteger(page) || page < 1 || page > 1000000 || typeof search !== 'string' || search.length > 255) {
    return res.status(400).json(formatResponse(false, 'Invalid project search'));
  }
  const pageSize = 25;
  const projects = await listProjects(search.trim(), page, pageSize);
  res.json(formatResponse(true, 'Campus projects', { ...projects, page, page_size: pageSize }));
}

async function layout(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) return res.status(400).json(formatResponse(false, 'Invalid campus ID'));
  const campus = await loadCampus('p.id = $1', [id], { publishedOnly: false });
  if (!campus) return res.status(404).json(formatResponse(false, 'Campus project not found'));
  return res.json(formatResponse(true, 'Campus layout', campus));
}

module.exports = { list, layout };
