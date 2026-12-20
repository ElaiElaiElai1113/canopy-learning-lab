CREATE ROLE reader LOGIN;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE TABLE lessons (
  id integer PRIMARY KEY,
  title text NOT NULL,
  excerpt text NOT NULL,
  published boolean NOT NULL,
  track text NOT NULL CHECK (track IN ('open', 'field')),
  terms tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', excerpt), 'B')
  ) STORED
);
CREATE INDEX lesson_terms ON lessons USING gin(terms);

INSERT INTO lessons VALUES
  (1, 'Life between tides', 'Mangrove roots slow the current and trap fine sediment.', true, 'open'),
  (2, 'Mapping a mangrove', 'Map the mangrove canopy along a fixed transect at low tide.', true, 'field'),
  (3, 'Unpublished mangrove notes', 'Unpublished work in progress.', false, 'open'),
  (4, 'Identifying shorebirds', 'Look for a curved bill and long legs on the mudflat.', true, 'open');

CREATE TABLE notes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner text NOT NULL DEFAULT current_setting('lab.learner'),
  request text NOT NULL,
  lesson integer NOT NULL REFERENCES lessons(id),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 240),
  UNIQUE (learner, request)
);
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON lessons, notes TO reader;
GRANT INSERT (request, lesson, body) ON notes TO reader;
CREATE POLICY enrolled ON lessons FOR SELECT TO reader
  USING (published AND (track = 'open' OR current_setting('lab.learner') = 'reed'));
CREATE POLICY own_notes ON notes FOR SELECT TO reader
  USING (learner = current_setting('lab.learner') AND EXISTS (
    SELECT 1 FROM lessons WHERE id = notes.lesson
  ));
CREATE POLICY allowed_note ON notes FOR INSERT TO reader
  WITH CHECK (learner = current_setting('lab.learner') AND EXISTS (
    SELECT 1 FROM lessons WHERE id = notes.lesson
  ));
