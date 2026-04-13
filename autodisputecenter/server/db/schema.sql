-- =============================================
-- AutoDisputeCenter — Supabase Database Schema
-- Run this in Supabase SQL Editor (supabase.com → SQL Editor)
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- USERS
-- =============================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('consumer', 'dealer')),
  verified BOOLEAN DEFAULT FALSE,
  verify_code VARCHAR(6),
  verify_code_expires TIMESTAMPTZ,
  dealer_id UUID,  -- links dealer users to a dealer record
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- DEALERS
-- =============================================
CREATE TABLE dealers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  brand VARCHAR(100),
  city VARCHAR(100),
  address TEXT,
  phone VARCHAR(20),
  email VARCHAR(255),
  contact_name VARCHAR(255),
  contact_title VARCHAR(255),
  rating DECIMAL(3,1) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- TICKETS
-- =============================================
CREATE TABLE tickets (
  id VARCHAR(20) PRIMARY KEY,  -- e.g. ADC-2026-09241
  consumer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  dealer_id UUID REFERENCES dealers(id) ON DELETE SET NULL,
  consumer_name VARCHAR(255) NOT NULL,
  consumer_email VARCHAR(255) NOT NULL,
  topic VARCHAR(100) NOT NULL,
  vehicle VARCHAR(255),
  vin VARCHAR(17),
  purchase_date DATE,
  status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  dealer_viewed BOOLEAN DEFAULT FALSE,
  consumer_viewed BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- MESSAGES
-- =============================================
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id VARCHAR(20) REFERENCES tickets(id) ON DELETE CASCADE,
  sender_role VARCHAR(20) NOT NULL CHECK (sender_role IN ('consumer', 'dealer', 'system')),
  sender_name VARCHAR(255) NOT NULL,
  text TEXT,
  audio_url TEXT,
  transcript TEXT,
  translation TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- ATTACHMENTS
-- =============================================
CREATE TABLE attachments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id VARCHAR(20) REFERENCES tickets(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_url TEXT NOT NULL,
  file_size INTEGER,
  file_type VARCHAR(100),
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- INDEXES for performance
-- =============================================
CREATE INDEX idx_tickets_consumer ON tickets(consumer_id);
CREATE INDEX idx_tickets_dealer ON tickets(dealer_id);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_messages_ticket ON messages(ticket_id);
CREATE INDEX idx_attachments_ticket ON attachments(ticket_id);
CREATE INDEX idx_users_email ON users(email);

-- =============================================
-- SEED: Insert the 12 demo dealers
-- =============================================
INSERT INTO dealers (name, brand, city, address, phone, email, contact_name, contact_title, rating) VALUES
('Sunset Toyota', 'Toyota', 'Los Angeles', '3400 Wilshire Blvd, Los Angeles, CA 90010', '(213) 555-0101', 'contact@sunsettoyota.com', 'Michael Torres', 'Customer Relations Manager', 3.8),
('Bay Area BMW', 'BMW', 'San Francisco', '1800 Market St, San Francisco, CA 94102', '(415) 555-0188', 'service@bayareabmw.com', 'Sandra Lee', 'Client Services Director', 4.2),
('Pacific Honda SD', 'Honda', 'San Diego', '5200 Mission Gorge Rd, San Diego, CA 92120', '(619) 555-0234', NULL, 'James Ortega', 'Service Coordinator', 3.5),
('Capital Ford', 'Ford', 'Sacramento', '2900 Fulton Ave, Sacramento, CA 95821', '(916) 555-0312', 'info@capitalford.com', 'Patricia Nguyen', 'Customer Experience Lead', 4.0),
('Valley Chevrolet', 'Chevrolet', 'Fresno', '700 E Shaw Ave, Fresno, CA 93710', '(559) 555-0478', NULL, 'Robert Martinez', 'General Manager', 3.2),
('Silicon Valley Honda', 'Honda', 'San Jose', '1650 Blossom Hill Rd, San Jose, CA 95124', '(408) 555-0567', 'hello@svhonda.com', 'Amy Chen', 'Customer Success Manager', 4.5),
('LA Toyota North', 'Toyota', 'Los Angeles', '10900 Sepulveda Blvd, Mission Hills, CA 91345', '(818) 555-0643', 'support@latoyotanorth.com', 'David Ramirez', 'Service Relations Manager', 3.9),
('Long Beach Ford', 'Ford', 'Long Beach', '3500 Cherry Ave, Long Beach, CA 90807', '(562) 555-0711', NULL, 'Karen Williams', 'Customer Care Specialist', 3.7),
('Anaheim Chevrolet', 'Chevrolet', 'Anaheim', '200 W Katella Ave, Anaheim, CA 92802', '(714) 555-0829', 'fleet@anaheimchev.com', 'Brian Johnson', 'Fleet & Customer Manager', 4.1),
('Sacramento BMW', 'BMW', 'Sacramento', '3100 Bradshaw Rd, Sacramento, CA 95827', '(916) 555-0955', 'concierge@sacbmw.com', 'Claire Hoffman', 'Client Relations Concierge', 4.6),
('Riverside Toyota', 'Toyota', 'Riverside', '7777 Indiana Ave, Riverside, CA 92504', '(951) 555-1023', NULL, 'Tony Vasquez', 'Customer Support Lead', 3.4),
('Bakersfield Honda', 'Honda', 'Bakersfield', '5000 Wible Rd, Bakersfield, CA 93313', '(661) 555-1134', 'customercare@bakhonda.com', 'Lisa Patel', 'Customer Relations Specialist', 3.9);
