-- Bishkek universities. Source: Wikipedia category "Universities in Bishkek".
-- Person pages in the source category are intentionally not inserted.
-- Existing Russian-language seeded names are left untouched; no fake tax IDs/contacts.

INSERT INTO universities (name, city, country, active)
SELECT v.name, v.city, v.country, true
FROM (VALUES
  ('Academy of the Ministry of Internal Affairs of Kyrgyzstan', 'Bishkek', 'Kyrgyzstan'),
  ('Ala-Too International University', 'Bishkek', 'Kyrgyzstan'),
  ('American University of Central Asia', 'Bishkek', 'Kyrgyzstan'),
  ('Bishkek State University', 'Bishkek', 'Kyrgyzstan'),
  ('Diplomatic Academy of the Ministry of Foreign Affairs of the Kyrgyz Republic', 'Bishkek', 'Kyrgyzstan'),
  ('International University of Kyrgyzstan', 'Bishkek', 'Kyrgyzstan'),
  ('Kyrgyz Economic University', 'Bishkek', 'Kyrgyzstan'),
  ('Kyrgyz National University', 'Bishkek', 'Kyrgyzstan'),
  ('Kyrgyz National University named after Jusup Balasagyn', 'Bishkek', 'Kyrgyzstan'),
  ('Kyrgyz State Medical Academy', 'Bishkek', 'Kyrgyzstan'),
  ('Kyrgyz Technical University', 'Bishkek', 'Kyrgyzstan'),
  ('Kyrgyz-Russian Slavic University', 'Bishkek', 'Kyrgyzstan'),
  ('Kyrgyz-Turkish Manas University', 'Bishkek', 'Kyrgyzstan'),
  ('Military Institute of the Armed Forces of the Kyrgyz Republic', 'Bishkek', 'Kyrgyzstan'),
  ('Кыргызский национальный университет имени Жусупа Баласагына', 'Бишкек', 'Кыргызстан'),
  ('Кыргызско-Российский Славянский университет', 'Бишкек', 'Кыргызстан'),
  ('Кыргызский государственный технический университет имени И. Раззакова', 'Бишкек', 'Кыргызстан')
) AS v(name, city, country)
WHERE NOT EXISTS (
  SELECT 1 FROM universities u WHERE u.name = v.name
);
