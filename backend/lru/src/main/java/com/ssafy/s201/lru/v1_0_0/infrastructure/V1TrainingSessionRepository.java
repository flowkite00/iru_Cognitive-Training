package com.ssafy.s201.lru.v1_0_0.infrastructure;

import java.util.List;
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
                    (
                        SELECT domain_id
                        FROM public.games
                        WHERE game_id = :gameId
                    ),
                    :gameId,
                    :gameOrder,
                    :status,
                    :tutorialPlayed,
                    now()
                )
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("trainingSessionId", trainingSessionId)
                .addValue("gameId", gameId)
                .addValue("gameOrder", gameOrder)
                .addValue("status", "READY")
                .addValue("tutorialPlayed", 0);

        GeneratedKeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(sql, params, keyHolder, new String[]{"session_game_id"});
        if (keyHolder.getKey() == null) {
            throw new IllegalStateException("Failed to create session game");
        }
        return new V1SessionGameRecord(keyHolder.getKey().longValue(), findDomainIdByGameId(gameId), gameId, gameOrder);
    }

    private Long findDomainIdByGameId(long gameId) {
        String sql = """
                SELECT domain_id
                FROM public.games
                WHERE game_id = :gameId
                LIMIT 1
                """;
        List<Long> domainIds = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource().addValue("gameId", gameId),
                (rs, rowNum) -> rs.getLong("domain_id")
        );
        return domainIds.isEmpty() ? null : domainIds.get(0);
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

    public record V1SessionGameRecord(
            Long sessionGameId,
            Long domainId,
            Long gameId,
            Integer gameOrder
    ) {
    }
}
