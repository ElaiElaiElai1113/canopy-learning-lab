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

-- The role selector is an explicit local fixture. No public authentication.
CREATE SEQUENCE published_ids START 100000;
GRANT USAGE ON SEQUENCE published_ids TO reader;
GRANT INSERT (id,title,excerpt,published,track) ON lessons TO reader;
CREATE POLICY publish ON lessons FOR INSERT TO reader WITH CHECK
 (current_setting('lab.learner')='reed' AND published AND id>=100000);

CREATE TABLE library (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 title text NOT NULL, track text CHECK (track IN ('open','field')),
 passages text[] NOT NULL, approved boolean NOT NULL DEFAULT false
);
ALTER TABLE library ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON library TO reader;
GRANT UPDATE(approved) ON library TO reader;
CREATE POLICY library_trainer ON library TO reader USING (current_setting('lab.learner')='reed');
CREATE POLICY library_learner ON library FOR SELECT TO reader USING (approved AND track='open');

CREATE TABLE history (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 learner text NOT NULL DEFAULT current_setting('lab.learner'),
 request text NOT NULL, kind text NOT NULL, input jsonb NOT NULL,
 result jsonb NOT NULL, guard text, units integer NOT NULL DEFAULT 0,
 created timestamptz NOT NULL DEFAULT now(),
 UNIQUE(learner,request), UNIQUE(learner,guard)
);
ALTER TABLE history ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON history TO reader;
CREATE POLICY private_history ON history TO reader USING (learner=current_setting('lab.learner'));

CREATE TABLE board (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 author text NOT NULL DEFAULT current_setting('lab.learner'),
 topic text NOT NULL CHECK (topic IN ('partner','forum')),
 content text NOT NULL, decision text, response text
);
ALTER TABLE board ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON board TO reader;
GRANT UPDATE(decision,response) ON board TO reader;
CREATE POLICY read_board ON board FOR SELECT TO reader
 USING (author=current_setting('lab.learner') OR current_setting('lab.learner')='reed' OR topic='forum');
CREATE POLICY post ON board FOR INSERT TO reader WITH CHECK(author=current_setting('lab.learner'));
CREATE POLICY resolve ON board FOR UPDATE TO reader
 USING (current_setting('lab.learner')='reed' AND author<>'reed' AND decision IS NULL)
 WITH CHECK (current_setting('lab.learner')='reed' AND decision IN ('approved','revise','accepted'));

CREATE TABLE crew (
 learner text PRIMARY KEY DEFAULT current_setting('lab.learner'),
 site text NOT NULL CHECK(site IN ('Cove','River','Marsh')),
 seen timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crew ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON crew TO reader;
CREATE POLICY see_crew ON crew FOR SELECT TO reader USING(true);
CREATE POLICY check_in ON crew TO reader USING(learner=current_setting('lab.learner'));
