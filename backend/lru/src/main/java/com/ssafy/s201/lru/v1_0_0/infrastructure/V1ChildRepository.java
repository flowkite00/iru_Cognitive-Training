package com.ssafy.s201.lru.v1_0_0.infrastructure;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class V1ChildRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public V1ChildRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public long insertChild(int age, String name) {
        String sql = """
                INSERT INTO public.children (age, name, created_at)
                VALUES (:age, :name, now())
                """;

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("age", age)
                        .addValue("name", name),
                keyHolder,
                new String[]{"child_id"}
        );
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create child");
        }
        return keyHolder.getKey().longValue();
    }

    public boolean existsById(long childId) {
        String sql = """
                SELECT EXISTS (
                    SELECT 1
                    FROM public.children
                    WHERE child_id = :childId
                )
                """;

        Boolean exists = jdbcTemplate.queryForObject(
                sql,
                new MapSqlParameterSource("childId", childId),
                Boolean.class
        );
        return Boolean.TRUE.equals(exists);
    }
}
