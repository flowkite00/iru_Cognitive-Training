package com.ssafy.s201.lru.app.infrastructure.repository;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Collections;
import java.util.List;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ShadowProblemRepository {

    private final NamedParameterJdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public ShadowProblemRepository(
            NamedParameterJdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    public List<ShadowProblemRecord> findRandomActiveProblems(
            long gameId,
            int difficultyLevel,
            int limit
    ) {
        String sql = """
                SELECT
                    problem_id,
                    stem_text,
                    shuffle_enabled,
                    audio_enabled,
                    content_config::text AS content_config,
                    rule_config::text AS rule_config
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

        return jdbcTemplate.query(sql, parameters, (rs, rowNum) -> new ShadowProblemRecord(
                rs.getLong("problem_id"),
                rs.getString("stem_text"),
                rs.getInt("shuffle_enabled") == 1,
                rs.getInt("audio_enabled") == 1,
                readJson(rs.getString("content_config")),
                readJson(rs.getString("rule_config"))
        ));
    }

    public List<ShadowChoiceRecord> findChoicesByProblemIds(List<Long> problemIds) {
        if (problemIds == null || problemIds.isEmpty()) {
            return Collections.emptyList();
        }

        String sql = """
                SELECT
                    problem_id,
                    choice_id,
                    is_correct,
                    choice_config::text AS choice_config
                FROM public.problem_choices
                WHERE problem_id IN (:problemIds)
                ORDER BY problem_id ASC, choice_id ASC
                """;

        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("problemIds", problemIds);

        return jdbcTemplate.query(sql, parameters, (rs, rowNum) -> new ShadowChoiceRecord(
                rs.getLong("problem_id"),
                rs.getLong("choice_id"),
                rs.getInt("is_correct") == 1,
                readJson(rs.getString("choice_config"))
        ));
    }

    private JsonNode readJson(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return objectMapper.nullNode();
        }
        try {
            return objectMapper.readTree(rawJson);
        } catch (IOException exception) {
            throw new UncheckedIOException("Failed to parse shadow game JSON from database", exception);
        }
    }

    public record ShadowProblemRecord(
            Long problemId,
            String stemText,
            boolean shuffleEnabled,
            boolean audioEnabled,
            JsonNode contentConfig,
            JsonNode ruleConfig
    ) {
    }

    public record ShadowChoiceRecord(
            Long problemId,
            Long choiceId,
            boolean isCorrect,
            JsonNode choiceConfig
    ) {
    }
}
