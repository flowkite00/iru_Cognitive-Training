package com.ssafy.s201.lru.app.infrastructure.repository;

import java.util.Collections;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class VisualChoiceProblemRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;

    public VisualChoiceProblemRepository(NamedParameterJdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<VisualProblemRecord> findRandomActiveProblems(
            long gameId,
            int difficultyLevel,
            int limit
    ) {
        String sql = """
                SELECT
                    problem_id,
                    shuffle_enabled
                FROM public.problems
                WHERE game_id = :gameId
                  AND difficulty_level = :difficultyLevel
                  AND status = 'ACTIVE'
                ORDER BY RANDOM()
                LIMIT :limit
                """;

        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("gameId", gameId)
                .addValue("difficultyLevel", difficultyLevel)
                .addValue("limit", limit);

        return jdbcTemplate.query(sql, parameters, (rs, rowNum) -> new VisualProblemRecord(
                rs.getLong("problem_id"),
                rs.getInt("shuffle_enabled") == 1
        ));
    }

    public List<VisualChoiceRecord> findChoicesByProblemIds(List<Long> problemIds) {
        if (problemIds == null || problemIds.isEmpty()) {
            return Collections.emptyList();
        }

        String sql = """
                SELECT
                    problem_id,
                    choice_id,
                    is_correct
                FROM public.problem_choices
                WHERE problem_id IN (:problemIds)
                ORDER BY problem_id ASC, choice_id ASC
                """;

        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("problemIds", problemIds);

        return jdbcTemplate.query(sql, parameters, (rs, rowNum) -> new VisualChoiceRecord(
                rs.getLong("problem_id"),
                rs.getLong("choice_id"),
                rs.getInt("is_correct") == 1
        ));
    }

    public record VisualProblemRecord(
            Long problemId,
            boolean shuffleEnabled
    ) {
    }

    public record VisualChoiceRecord(
            Long problemId,
            Long choiceId,
            boolean isCorrect
    ) {
    }
}
