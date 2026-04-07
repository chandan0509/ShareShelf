
-- Remove existing NGO sample data
DELETE FROM public.receiving_centers WHERE type = 'ngo' AND user_id IS NULL;

-- Insert Telangana NGO branches
INSERT INTO public.receiving_centers (name, address, latitude, longitude, type, user_id) VALUES
  ('Hyderabad Food Bank', '6-3-347, Durgabai Deshmukh Colony, Banjara Hills, Hyderabad, Telangana 500034', 17.4126, 78.4482, 'ngo', NULL),
  ('Warangal Community Relief Center', 'H.No. 5-1-26, Hanamkonda, Warangal, Telangana 506001', 17.9784, 79.5941, 'ngo', NULL),
  ('Karimnagar Sewa Kendra', 'Plot No. 12, Jyothi Nagar, Karimnagar, Telangana 505001', 18.4386, 79.1288, 'ngo', NULL),
  ('Nizamabad Helping Hands', '2-5-894, Beside RTO Office, Nizamabad, Telangana 503001', 18.6725, 78.0941, 'ngo', NULL),

-- Insert Andhra Pradesh NGO branches
  ('Vijayawada Annadata Trust', 'D.No. 29-12-57, Gandhi Nagar, Vijayawada, Andhra Pradesh 520003', 16.5062, 80.6480, 'ngo', NULL),
  ('Visakhapatnam Care Foundation', 'D.No. 7-1-67, Jagadamba Junction, Visakhapatnam, Andhra Pradesh 530020', 17.7231, 83.3012, 'ngo', NULL),
  ('Tirupati Seva Samithi', 'H.No. 15-142, Tilak Road, Tirupati, Andhra Pradesh 517501', 13.6288, 79.4192, 'ngo', NULL),
  ('Guntur Navodaya Food Trust', 'D.No. 4-19-14, Brodipet, Guntur, Andhra Pradesh 522002', 16.3067, 80.4365, 'ngo', NULL);
