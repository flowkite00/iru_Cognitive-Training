package com.ssafy.s201.lru.app.infrastructure.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ReasoningSpeechResultRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public ReasoningSpeechResultRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Optional<Long> findSessionGameId(long trainingSessionId, long gameId) {
        String sql = """
                SELECT session_game_id
                FROM public.training_session_games
                WHERE training_session_id = :trainingSessionId
                  AND game_id = :gameId
                ORDER BY session_game_id ASC
                LIMIT 1
                """;

        List<Long> rows = jdbcTemplate.query(
                sql,
                new MapSqlParameterSource()
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("gameId", gameId),
                (rs, rowNum) -> rs.getLong("session_game_id")
        );
        return rows.stream().findFirst();
    }

    public void insertProblemResults(List<ProblemResultRow> rows) {
        String sql = """
                INSERT INTO public.training_session_problem_results (
                    training_session_id,
                    session_game_id,
                    game_id,
                    problem_id,
                    result_type,
                    order_no,
                    presented_payload,
                    selected_answer,
                    is_correct,
                    started_at,
                    submitted_at,
                    duration_ms,
                    answer_change_count,
                    result_payload,
                    created_at
                )
                VALUES (
                    :trainingSessionId,
                    :sessionGameId,
                    :gameId,
                    :problemId,
                    :resultType,
                    :orderNo,
                    CAST(:presentedPayload AS jsonb),
                    :selectedAnswer,
                    :isCorrect,
                    :startedAt,
                    :submittedAt,
                    :durationMs,
                    :answerChangeCount,
                    CAST(:resultPayload AS jsonb),
                    now()
                )
                """;

        MapSqlParameterSource[] params = rows.stream()
                .map(this::problemResultParameters)
                .toArray(MapSqlParameterSource[]::new);

        jdbcTemplate.batchUpdate(sql, params);
    }

    public void markSessionGameCompleted(long trainingSessionId, long sessionGameId) {
        String sql = """
                UPDATE public.training_session_games
                SET status = :status,
                    ended_at = now()
                WHERE training_session_id = :trainingSessionId
                  AND session_game_id = :sessionGameId
                """;

        jdbcTemplate.update(
                sql,
                new MapSqlParameterSource()
                        .addValue("status", "COMPLETED")
                        .addValue("trainingSessionId", trainingSessionId)
                        .addValue("sessionGameId", sessionGameId)
        );
    }

    private MapSqlParameterSource problemResultParameters(ProblemResultRow row) {
        return new MapSqlParameterSource()
                .addValue("trainingSessionId", row.trainingSessionId())
                .addValue("sessionGameId", row.sessionGameId())
                .addValue("gameId", row.gameId())
                .addValue("problemId", row.problemId())
                .addValue("resultType", row.resultType())
                .addValue("orderNo", row.orderNo())
                .addValue("presentedPayload", row.presentedPayload())
                .addValue("selectedAnswer", row.selectedAnswer())
                .addValue("isCorrect", row.isCorrect())
                .addValue("startedAt", row.startedAt())
                .addValue("submittedAt", row.submittedAt())
                .addValue("durationMs", row.durationMs())
                .addValue("answerChangeCount", row.answerChangeCount())
                .addValue("resultPayload", row.resultPayload());
    }

    public record ProblemResultRow(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            Long problemId,
            String resultType,
            Integer orderNo,
            String presentedPayload,
            String selectedAnswer,
            Integer isCorrect,
            LocalDateTime startedAt,
            LocalDateTime submittedAt,
            Integer durationMs,
            Integer answerChangeCount,
            String resultPayload
    ) {
    }
}
