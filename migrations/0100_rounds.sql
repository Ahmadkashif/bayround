create table house (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  name text not null, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create table bay (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  house_id text not null references house(id) on delete cascade,
  name text not null, crop text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- A place where a card hangs. "hung" is the day the card there now was put up.
create table spot (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  bay_id text not null references bay(id) on delete cascade,
  label text not null, card text not null, hung text not null, active integer not null default 1,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create table insect (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  key text not null, active integer not null default 0, look real, act real,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (workspace_id, key)
);
-- A line for one bay that differs from the line for the whole site.
create table bay_line (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  bay_id text not null references bay(id) on delete cascade, key text not null, look real, act real,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (bay_id, key)
);
create table step (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  key text not null, moment text not null check (moment in ('rising','act')), text text not null, days integer not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
-- marks: [{k, x, y, s, by, gone}] with x and y in millimetres on the flat card. counts: {insect: number}.
-- corners: the card's four corners set by a person, as fractions of the photo.
-- An insect missing from counts was not looked for, which is not the same as 0.
create table reading (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  spot_id text not null references spot(id) on delete cascade,
  hung text not null, read_on text not null,
  source text not null check (source in ('photo','typed')),
  state text not null check (state in ('counting','check','checked','refused')),
  problem text, file_id text references file(id) on delete set null,
  marks text not null default '[]', extra text not null default '{}', counts text not null default '{}', machine text,
  corners text, width_mm real, height_mm real, px_per_mm real, soft_mm real, model text,
  note text not null default '', version integer not null default 1,
  taken_name text not null, checked_name text, checked_at text, client_id text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at text,
  unique (workspace_id, client_id)
);
create index reading_by_day on reading (workspace_id, read_on);
create index reading_by_spot on reading (spot_id, read_on);
create table task (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  bay_id text not null references bay(id) on delete cascade, key text, week text not null,
  why text not null check (why in ('rising','act','own')), text text not null, due_on text not null,
  level real, done_at text, done_name text, note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
create index task_by_bay on task (bay_id, week);
create table alert (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  bay_id text not null references bay(id) on delete cascade, key text not null, week text not null, status text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  unique (bay_id, key, week, status)
);
-- A week as it was when someone chose to share it.
create table report (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  week text not null, body text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')), updated_at text,
  unique (workspace_id, week)
);
