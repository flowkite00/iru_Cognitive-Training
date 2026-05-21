package com.ssafy.s201.lru.v1_0_0.infrastructure;

import java.util.List;
import java.util.Optional;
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

    public V1SessionGameRecord insertSessionGame(
            long trainingSessionId,
            long gameId,
            int gameOrder
    ) {
        Long domainId = jdbcTemplate.queryForObject(
                """
                        SELECT domain_id
                        FROM public.games
                        WHERE game_id = :gameId
                        """,
                new MapSqlParameterSource("gameId", gameId),
                Long.class
        );
        if (domainId == null) {
            throw new IllegalStateException("Failed to resolve game domain");
        }

        String sql = """
                INSERT INTO public.training_session_games (
                    training_session_id,
                    domain_id,
                    game_id,
                    game_order,
                    status,
                    tutorial_played,
                    created_at
                )
                VALUES (
                    :trainingSessionId,
                    :domainId,
                    :gameId,
                    :gameOrder,
                    :status,
                    :tutorialPlayed,
                    now()
                )
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("trainingSessionId", trainingSessionId)
                .addValue("domainId", domainId)
                .addValue("gameId", gameId)
                .addValue("gameOrder", gameOrder)
                .addValue("status", "READY")
                .addValue("tutorialPlayed", 0);

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, params, keyHolder, new String[]{"session_game_id"});
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create session game");
        }
        return new V1SessionGameRecord(keyHolder.getKey().longValue(), gameId, domainId, gameOrder);
    }

    public int completeTrainingSession(
            long trainingSessionId,
            Integer totalDurationSeconds
    ) {
        String sql = """
                UPDATE public.training_sessions
                SET status = :status,
                    ended_at = now(),
                    is_completed = :isCompleted,
                    total_duration_seconds = :totalDurationSeconds
                WHERE training_session_id = :trainingSessionId
                  AND NOT (status = 'COMPLETED' OR is_completed = 1)
                """;

        return jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("status", "COMPLETED")
                        .addValue("isCompleted", 1)
                        .addValue("totalDurationSeconds", totalDurationSeconds)
                        .addValue("trainingSessionId", trainingSessionId)
        );
    }

    public Optional<V1SessionCompletionRecord> findSessionCompletionRecord(long trainingSessionId) {
        String sql = """
                SELECT
                    child_id,
                    status,
                    is_completed
                FROM public.training_sessions
                WHERE training_session_id = :trainingSessionId
                """;

        List<V1SessionCompletionRecord> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource("trainingSessionId", trainingSessionId),
                (rs, rowNum) -> new V1SessionCompletionRecord(
                        rs.getLong("child_id"),
                        "COMPLETED".equalsIgnoreCase(rs.getString("status")) || rs.getInt("is_completed") == 1
                )
        );
        return rows.stream().findFirst();
    }

    public int incrementChildStampCount(long childId) {
        String sql = """
                UPDATE public.children
                SET stamp_count = LEAST(COALESCE(stamp_count, 0) + 1, 15)
                WHERE child_id = :childId
                """;

        return jdbcTemplate.update(sql, new MapSqlParameterSource("childId", childId));
    }

    public record V1SessionGameRecord(
            Long sessionGameId,
            Long gameId,
            Long domainId,
            Integer gameOrder
    ) {
    }

    public record V1SessionCompletionRecord(
            Long childId,
            boolean isCompleted
    ) {
    }
}
