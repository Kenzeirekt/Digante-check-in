-- Sample rooms for Digante Resorts, Mandarmoni
-- Run in the Supabase SQL Editor after 001_init_checkin_schema.sql
-- Adjust room numbers and default capacities to match your actual resort inventory.

INSERT INTO public.rooms (room_number, default_adults, default_children, total_capacity, is_active)
VALUES
  ('147', 3, 0, 3, true),
  ('148', 2, 1, 3, true),
  ('201', 2, 2, 4, true),
  ('202', 2, 0, 2, true),
  ('301', 4, 2, 6, true)
ON CONFLICT (room_number) DO NOTHING;
