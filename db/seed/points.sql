INSERT INTO placement_points (place, points)
SELECT place, CASE
    WHEN place = 1 THEN 100
    WHEN place = 2 THEN 70
    WHEN place = 3 THEN 50
    WHEN place = 4 THEN 40
    WHEN place <= 8 THEN 30
    WHEN place <= 16 THEN 20
    ELSE 10
END
FROM generate_series(1, 27) AS place
ON CONFLICT (place) DO UPDATE SET points = EXCLUDED.points;
