package com.ssafy.s201.lru.v1_0_0.infrastructure;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class V1TrainingSessionRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public V1TrainingSessionRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public long insertStartedSession(long childId) {
        String sql = """
                INSERT INTO public.training_sessions (
                    child_id,
                    status,
                    started_at,
                    is_completed,
                    created_at
                )
                VALUES (
                    :childId,
                    :status,
                    now(),
                    :isCompleted,
                    now()
                )
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("childId", childId)
                .addValue("status", "STARTED")
                .addValue("isCompleted", 0);

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, params, keyHolder, new String[]{"training_session_id"});
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create training session");
        }
        return keyHolder.getKey().longValue();
    }
}
