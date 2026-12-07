const { query } = require('../config/db');

async function listProjects(search, page, limit) {
  const { rows: [result] } = await query(`
    WITH matching AS MATERIALIZED (
      SELECT p.id, p.title, p.university, p.created_at, u.name AS creator_name, u.email AS creator_email
      FROM projects p JOIN users u ON u.id = p.owner_id
      WHERE $1 = '' OR strpos(lower(concat_ws(' ', p.title, p.university, u.name, u.email)), lower($1)) > 0
    ), projects_page AS (
      SELECT * FROM matching ORDER BY created_at DESC NULLS LAST, id DESC LIMIT $2 OFFSET $3
    ), summaries AS (
      SELECT p.*, links.published_at, links.is_published,
        (SELECT COUNT(*)::integer FROM blocks b WHERE b.project_id = p.id) AS places,
        (SELECT COUNT(*)::integer FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN blocks b ON b.id = f.block_id
          WHERE b.project_id = p.id) AS rooms
      FROM projects_page p CROSS JOIN LATERAL (
        SELECT MIN(created_at) AS published_at, COUNT(*) > 0 AS is_published FROM project_links WHERE project_id = p.id
      ) links
    )
    SELECT (SELECT COUNT(*)::integer FROM matching) AS total,
           COALESCE(json_agg(summaries ORDER BY created_at DESC NULLS LAST, id DESC), '[]'::json) AS items FROM summaries
  `, [search, limit, (page - 1) * limit]);
  return result;
}

module.exports = { listProjects };
