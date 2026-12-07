-- Enforce constraints on new writes while retaining imported rows for review.
ALTER TABLE projects
  ADD CONSTRAINT projects_gps_bounds_check CHECK (
    (top_left_lat IS NULL AND top_left_lng IS NULL AND bottom_right_lat IS NULL AND bottom_right_lng IS NULL)
    OR (top_left_lat IS NOT NULL AND top_left_lng IS NOT NULL AND bottom_right_lat IS NOT NULL AND bottom_right_lng IS NOT NULL
      AND top_left_lat <= 90 AND bottom_right_lat >= -90 AND top_left_lat > bottom_right_lat
      AND top_left_lng >= -180 AND bottom_right_lng <= 180 AND top_left_lng < bottom_right_lng)
  ) NOT VALID;

ALTER TABLE rooms
  ADD CONSTRAINT rooms_gps_check CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (latitude IS NOT NULL AND longitude IS NOT NULL
      AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  ) NOT VALID;

ALTER TABLE timetables
  ADD CONSTRAINT timetables_day_check CHECK (
    LOWER(day) IN ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
  ) NOT VALID,
  ADD CONSTRAINT timetables_time_order_check CHECK (start_time < end_time) NOT VALID;
