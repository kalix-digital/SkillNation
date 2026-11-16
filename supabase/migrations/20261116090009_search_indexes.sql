-- 0009 catalogue search indexes (SN-DBD-001 s13). Requires pg_trgm from 0000.

create index idx_courses_title_trgm
  on catalogue.courses using gin (title gin_trgm_ops);

create index idx_courses_search_trgm
  on catalogue.courses using gin ((coalesce(title, '') || ' ' || coalesce(subtitle, '')) gin_trgm_ops);
