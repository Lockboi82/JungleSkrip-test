alter table js_profile add column if not exists per_cap_cents integer not null default 50000;
alter table js_profile add column if not exists day_cap_cents integer not null default 200000;
alter table js_profile add column if not exists text_scale text not null default 'md';
alter table js_profile add column if not exists high_contrast boolean not null default false;
alter table js_profile add column if not exists reduce_motion boolean not null default false;
