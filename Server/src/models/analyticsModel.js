const { query } = require('../config/db');

async function recordView(token, eventId, visitorId, roomId) {
  const { rows } = await query(`
    WITH target AS (
      SELECT link.project_id FROM project_links link WHERE LOWER(link.token) = LOWER($1)
      AND ($4::integer IS NULL OR EXISTS (
        SELECT 1 FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN blocks b ON b.id = f.block_id
        WHERE r.id = $4 AND b.project_id = link.project_id
      ))
    ), saved AS (
      INSERT INTO campus_view_events (id, visitor_id, project_id, room_id, kind)
      SELECT $2, $3, project_id, $4, CASE WHEN $4 IS NULL THEN 'campus' ELSE 'room' END FROM target
      ON CONFLICT (id) DO NOTHING RETURNING id
    )
    SELECT EXISTS (SELECT 1 FROM target) AS found
  `, [token, eventId, visitorId, roomId]);
  return rows[0].found;
}

async function report(days, campusId) {
  const { rows: [result] } = await query(`
    WITH bounds AS (
      SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date AS today
    ), activity AS MATERIALIZED (
      SELECT e.*, (e.viewed_at AT TIME ZONE 'Asia/Kolkata')::date AS day
      FROM campus_view_events e CROSS JOIN bounds
      WHERE e.viewed_at >= ((today - ($1::integer - 1))::timestamp AT TIME ZONE 'Asia/Kolkata')
        AND EXISTS (SELECT 1 FROM project_links l WHERE l.project_id = e.project_id)
        AND ($2::integer IS NULL OR e.project_id = $2)
    ), daily AS (
      SELECT day, COUNT(*) FILTER (WHERE kind = 'campus')::integer AS campus_views,
             COUNT(DISTINCT visitor_id) FILTER (WHERE kind = 'campus')::integer AS visitors
      FROM activity GROUP BY day
    ), campus_traffic AS (
      SELECT project_id, COUNT(*) FILTER (WHERE kind = 'campus')::integer AS campus_views,
             COUNT(DISTINCT visitor_id) FILTER (WHERE kind = 'campus')::integer AS visitors
      FROM activity GROUP BY project_id
    ), campuses AS (
      SELECT p.id, p.title, p.university, COALESCE(traffic.campus_views, 0) AS campus_views,
             COALESCE(traffic.visitors, 0) AS visitors
      FROM projects p LEFT JOIN campus_traffic traffic ON traffic.project_id = p.id
      WHERE ($2::integer IS NULL OR p.id = $2) AND EXISTS (SELECT 1 FROM project_links l WHERE l.project_id = p.id)
    ), popular_rooms AS (
      SELECT r.id, r.name, b.name AS building, f.floor_number, COUNT(*)::integer AS views,
             COUNT(DISTINCT a.visitor_id)::integer AS visitors
      FROM activity a JOIN rooms r ON r.id = a.room_id JOIN floors f ON f.id = r.floor_id
      JOIN blocks b ON b.id = f.block_id JOIN projects p ON p.id = a.project_id
      WHERE $2::integer IS NOT NULL AND a.kind = 'room' GROUP BY r.id, b.id, f.id
      ORDER BY views DESC, r.id LIMIT 8
    ), dates AS (
      SELECT to_char(today - series.days_ago, 'YYYY-MM-DD') AS date,
             COALESCE(d.campus_views, 0) AS campus_views, COALESCE(d.visitors, 0) AS visitors
      FROM bounds CROSS JOIN generate_series($1::integer - 1, 0, -1) AS series(days_ago)
      LEFT JOIN daily d ON d.day = today - series.days_ago
    )
    SELECT (SELECT json_build_object(
             'visitors', COUNT(DISTINCT visitor_id) FILTER (WHERE kind = 'campus'),
             'campus_views', COUNT(*) FILTER (WHERE kind = 'campus')
           ) FROM activity) AS totals,
           (SELECT COALESCE(json_agg(dates ORDER BY date), '[]'::json) FROM dates) AS daily,
           (SELECT COALESCE(json_agg(campuses ORDER BY campus_views DESC, LOWER(title), id), '[]'::json) FROM campuses) AS campuses,
           (SELECT COALESCE(json_agg(popular_rooms ORDER BY views DESC, id), '[]'::json) FROM popular_rooms) AS popular_rooms,
           (SELECT COUNT(*)::integer FROM campuses) AS campus_count
  `, [days, campusId]);
  return result;
}

module.exports = { recordView, report };
